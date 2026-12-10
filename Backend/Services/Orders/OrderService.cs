using Backend.DAL;
using Backend.Model;
using Backend.Services.Common;
using Backend.Services.DTOs;
using Microsoft.EntityFrameworkCore;

namespace Backend.Services.Orders;

public class OrderService(AppDbContext db) : IOrderService
{
    private static readonly Dictionary<OrderStatus, OrderStatus[]> AllowedTransitions = new()
    {
        [OrderStatus.Pending] = [OrderStatus.Paid, OrderStatus.Cancelled],
        [OrderStatus.Paid] = [OrderStatus.Shipped, OrderStatus.Cancelled],
        [OrderStatus.Shipped] = [OrderStatus.Delivered],
        [OrderStatus.Delivered] = [],
        [OrderStatus.Cancelled] = []
    };

    public static bool TryParseStatus(string? value, out OrderStatus status)
    {
        status = default;
        return !string.IsNullOrWhiteSpace(value)
               && !char.IsDigit(value.Trim()[0])
               && Enum.TryParse(value.Trim(), ignoreCase: true, out status)
               && Enum.IsDefined(status);
    }

    public async Task<Result<OrderDto>> CreateFromCartAsync(int userId)
    {
        await using var transaction = await db.Database.BeginTransactionAsync();

        var cartItems = await db.CartItems.AsNoTracking()
            .Where(i => i.Cart!.UserId == userId)
            .OrderBy(i => i.Id)
            .Select(i => new { i.Id, i.ProductId, i.Quantity, i.Product!.Name, i.Product.Price })
            .ToListAsync();

        if (cartItems.Count == 0)
            return Result<OrderDto>.Invalid("The cart is empty.");

        foreach (var item in cartItems)
        {
            var updated = await db.Products
                .Where(p => p.Id == item.ProductId && p.StockQuantity >= item.Quantity)
                .ExecuteUpdateAsync(s => s.SetProperty(p => p.StockQuantity, p => p.StockQuantity - item.Quantity));

            if (updated == 0)
                return Result<OrderDto>.Conflict(
                    $"Not enough stock for \"{item.Name}\". Please update the quantity in your cart.");
        }

        var order = new Order
        {
            UserId = userId,
            Status = OrderStatus.Pending,
            CreatedAt = DateTime.UtcNow,
            Items = cartItems
                .Select(i => new OrderItem { ProductId = i.ProductId, Quantity = i.Quantity, UnitPrice = i.Price })
                .ToList()
        };
        order.TotalPrice = order.Items.Sum(i => i.UnitPrice * i.Quantity);
        db.Orders.Add(order);
        await db.SaveChangesAsync();

        var orderedIds = cartItems.Select(i => i.Id).ToList();
        await db.CartItems.Where(i => orderedIds.Contains(i.Id)).ExecuteDeleteAsync();

        await transaction.CommitAsync();

        return Result<OrderDto>.Ok((await FindAsync(order.Id))!);
    }

    public async Task<IReadOnlyList<OrderDto>> GetForUserAsync(int userId) =>
        await Project(db.Orders.Where(o => o.UserId == userId)).ToListAsync();

    public async Task<IReadOnlyList<OrderDto>> GetAllAsync(OrderStatus? status = null)
    {
        var orders = db.Orders.AsQueryable();
        if (status is { } wanted)
            orders = orders.Where(o => o.Status == wanted);
        return await Project(orders).ToListAsync();
    }

    public async Task<Result<OrderDto>> UpdateStatusAsync(int orderId, OrderStatus newStatus)
    {
        var order = await db.Orders.AsNoTracking()
            .Include(o => o.Items)
            .FirstOrDefaultAsync(o => o.Id == orderId);
        if (order is null)
            return Result<OrderDto>.NotFound("Order not found.");

        if (order.Status == newStatus)
            return Result<OrderDto>.Ok((await FindAsync(orderId))!);

        if (!AllowedTransitions[order.Status].Contains(newStatus))
            return Result<OrderDto>.Invalid($"The status cannot be changed from {order.Status} to {newStatus}.");

        await using var transaction = await db.Database.BeginTransactionAsync();

        var currentStatus = order.Status;
        var updated = await db.Orders
            .Where(o => o.Id == orderId && o.Status == currentStatus)
            .ExecuteUpdateAsync(s => s.SetProperty(o => o.Status, newStatus));
        if (updated == 0)
            return Result<OrderDto>.Conflict("The order was changed at the same time. Please reload and try again.");

        if (newStatus == OrderStatus.Cancelled)
        {
            foreach (var item in order.Items)
            {
                await db.Products
                    .Where(p => p.Id == item.ProductId)
                    .ExecuteUpdateAsync(s => s.SetProperty(p => p.StockQuantity, p => p.StockQuantity + item.Quantity));
            }
        }

        await transaction.CommitAsync();
        return Result<OrderDto>.Ok((await FindAsync(orderId))!);
    }

    private Task<OrderDto?> FindAsync(int orderId) =>
        Project(db.Orders.Where(o => o.Id == orderId)).FirstOrDefaultAsync();

    private static IQueryable<OrderDto> Project(IQueryable<Order> orders) =>
        orders.AsNoTracking()
            .OrderByDescending(o => o.CreatedAt)
            .ThenByDescending(o => o.Id)
            .Select(o => new OrderDto(
                o.Id,
                o.CreatedAt,
                o.Status.ToString(),
                o.TotalPrice,
                o.UserId,
                o.User!.Email,
                o.Items
                    .OrderBy(i => i.Id)
                    .Select(i => new OrderItemDto(
                        i.ProductId,
                        i.Product!.Name,
                        i.Quantity,
                        i.UnitPrice,
                        i.UnitPrice * i.Quantity))
                    .ToList()));
}